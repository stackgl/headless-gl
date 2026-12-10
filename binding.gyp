{
  'variables': {
    'platform': '<(OS)',
    'openssl_fips' : '0',
    'libc': '',
    # Set to 1 through GYP_DEFINES to strip webgl.node on Linux, as release.yml does for prebuilds. Local builds keep their symbols.
    'headless_gl_strip%': 0,
  },
  'conditions': [
    ['platform == "mac"', {'variables': {'platform': 'darwin'}}],
    ['platform == "win"', {'variables': {'platform': 'win32'}}],
    ['OS == "linux"', {'variables': {'libc': '<!(node "src/libc.js")'}}]
  ],
  'targets': [
    {
      'target_name': 'webgl',
      'variables': {
        # The folder in deps/ with the ANGLE libraries for this target. src/angle.js downloads them first when they're missing, as they are in the npm package.
        'angle_dir': '<!(node "src/angle.js" "<(OS)" "<(target_arch)" "<(libc)")',
      },
      'defines': [
        'VERSION=1.0.0'
      ],
      # A function that can end without returning its value is an error, not a warning, since compilers may treat the missing return as unreachable.
      'cflags_cc': [
        '-Werror=return-type'
      ],
      'sources': [
          'src/native/angle-log.cc',
          'src/native/bindings.cc',
          'src/native/webgl.cc',
          'src/native/SharedLibrary.cc',
          'src/native/angle-loader/egl_loader.cc',
          'src/native/angle-loader/gles_loader.cc'
      ],
      'include_dirs': [
        "<!(node -e \"require('nan')\")",
        '<(module_root_dir)/deps/include',
        "src/native/angle-includes"
      ],
      'library_dirs': [
        '<(module_root_dir)/deps/<(platform)'
      ],
      'conditions': [
        ['OS=="mac"', {
            'libraries': [
                '-framework QuartzCore',
                '-framework Quartz'
            ],
            'xcode_settings': {
              'GCC_ENABLE_CPP_RTTI': 'YES',
              'GCC_ENABLE_CPP_EXCEPTIONS': 'YES',
              'MACOSX_DEPLOYMENT_TARGET':'10.8',
              'CLANG_CXX_LIBRARY': 'libc++',
              'CLANG_CXX_LANGUAGE_STANDARD':'c++20',
              'GCC_VERSION': 'com.apple.compilers.llvm.clang.1_0',
              'WARNING_CFLAGS': [
                '-Werror=return-type'
              ]
            },
            "copies": [
              {
                'destination': '<(PRODUCT_DIR)',
                'files': [
                  '<(module_root_dir)/<(angle_dir)/libEGL.dylib',
                  '<(module_root_dir)/<(angle_dir)/libGLESv2.dylib',
                ]
              }
           ]
        }],
        ['OS=="linux" and (target_arch=="x64" or target_arch=="arm64")', {
            # Node 22's headers build addons on Linux as C++17. This builds them as C++20, as on macOS and Windows.
            'cflags_cc': [
              '-std=gnu++20'
            ],
            # Prebuilds strip webgl.node when linking it, since prebuild's --strip would also run strip on vk_swiftshader_icd.json, which fails.
            'conditions': [
              ['headless_gl_strip==1', {
                'ldflags': [
                  '-s'
                ]
              }]
            ],
            # SwiftShader, for the swiftshader backend: ANGLE loads the Vulkan loader and the SwiftShader driver that the json names from its own folder.
            "copies": [
              {
                'destination': '<(PRODUCT_DIR)',
                'files': [
                  '<(module_root_dir)/<(angle_dir)/libEGL.so',
                  '<(module_root_dir)/<(angle_dir)/libGLESv2.so',
                  '<(module_root_dir)/<(angle_dir)/libvulkan.so.1',
                  '<(module_root_dir)/<(angle_dir)/libvk_swiftshader.so',
                  '<(module_root_dir)/<(angle_dir)/vk_swiftshader_icd.json',
                ]
              }
           ]
        }],
        ['OS=="win"', {
            'defines' : [
              'WIN32_LEAN_AND_MEAN',
              'VC_EXTRALEAN',
              'NOMINMAX',
            ],
            'msvs_settings': {
              'VCCLCompilerTool': {
                'AdditionalOptions': [
                  '/we4715', # not all control paths return a value
                ]
              }
            },
            'configurations': {
              'Release': {
                'msvs_settings': {
                  'VCCLCompilerTool': {
                    'RuntimeLibrary': 0, # static release
                    'Optimization': 0, # /Od, disabled
                    'FavorSizeOrSpeed': 1, # /Ot, favour speed over size
                    'InlineFunctionExpansion': 2, # /Ob2, inline anything eligible
                    'WholeProgramOptimization': 'false', # No
                    'OmitFramePointers': 'true',
                    'EnableFunctionLevelLinking': 'true',
                    'EnableIntrinsicFunctions': 'true',
                    'RuntimeTypeInfo': 'false',
                    'ExceptionHandling': '0',
                    'AdditionalOptions': [
                      '/MP', # compile across multiple CPUs
                    ]
                  },
                  'VCLinkerTool': {
                    'LinkTimeCodeGeneration': 0, # Link Time Code generation default
                    'OptimizeReferences': 1, # /OPT:NOREF
                    'EnableCOMDATFolding': 1, # /OPT:NOICF
                    'LinkIncremental': 2, # /INCREMENTAL
                    'AdditionalOptions': [
                      '/LTCG:OFF',
                    ]
                  }
                },
                'msvs_configuration_attributes':
                {
                    'OutputDirectory': '$(SolutionDir)$(ConfigurationName)',
                    'IntermediateDirectory': '$(OutDir)\\obj\\$(ProjectName)'
                }
              }
            },
            "copies": [
              {
                'destination': '<(PRODUCT_DIR)',
                'files': [
                  '<(module_root_dir)/<(angle_dir)/libEGL.dll',
                  '<(module_root_dir)/<(angle_dir)/libGLESv2.dll',
                ]
              }
           ]
          }
        ]
      ]
    }
  ]
}
